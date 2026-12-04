from typing import Literal
from pydantic import BaseModel


class CharacterIn(BaseModel):
    kind: Literal['gnome', 'santa'] = 'gnome'
    skin: Literal['#f0c9a0', '#d9a078', '#ad7250', '#704832'] = '#f0c9a0'
    hair: Literal['#f3eedc', '#deb76a', '#82543c', '#302721', '#b65b3d'] = '#f3eedc'
    coat: Literal['#d6402f', '#397957', '#4168a1', '#8b579c', '#343c48'] = '#d6402f'
    eyes: Literal['#272b26', '#477196', '#588251', '#8d6744'] = '#272b26'
    beard: Literal['full', 'short', 'none'] = 'full'
    accessory: Literal['none', 'antlers', 'glasses', 'earmuffs', 'scarf'] = 'none'


DEFAULT_CHARACTER = CharacterIn().model_dump()
